import { Server, Socket } from "socket.io";
import { jwtHelper } from "../shared/util/jwtHelper";
import config from "../config";
import { Secret } from "jsonwebtoken";
import { messageSocketHandlers } from "../modules/message/message.socket";
import { isSessionValid } from "../shared/util/sessionCheck";
import { Chat } from "../modules/chat/chat.model";

interface ISocketUser {
  userId: string;
  socketId: string;
}

interface IAuthenticatedSocket extends Socket {
  data: {
    userId?: string;
    userType?: string;
    email?: string;
  };
}

// Store online users with their socket IDs
export const onlineUsers = new Map<string, ISocketUser>();

/** The people this user has a chat with. Only they may see when this user is online (and vice versa). */
const getChatPartnerIds = async (userId: string): Promise<string[]> => {
  const chats = await Chat.find({ users: userId }).select("users").lean();
  const ids = new Set<string>();
  for (const chat of chats) {
    for (const member of chat.users) {
      const id = String(member);
      if (id !== userId) ids.add(id);
    }
  }
  return [...ids];
};

const socketsOf = (userIds: string[]): string[] =>
  Array.from(onlineUsers.values())
    .filter((entry) => userIds.includes(entry.userId))
    .map((entry) => entry.socketId);

const socketInit = (io: Server) => {
  // Middleware for authentication
  io.use(async (socket: IAuthenticatedSocket, next) => {
    try {

      // Check multiple sources for token: auth object, headers, or query parameters
      const token = 
        socket.handshake.auth.token || 
        socket.handshake.headers.authorization ||
        socket.handshake.query.token ||
        socket.handshake.query.Authorization;

      if (!token) {
        return next(new Error("Authentication error: No token provided"));
      }

      // Remove 'Bearer ' prefix if present
      const actualToken = token.startsWith("Bearer ") ? token.substring(7) : token;

      // Verify token
      const decoded = jwtHelper.verifyToken(
        actualToken,
        config.jwt.jwt_secret as Secret
      );

      if (!(await isSessionValid(decoded))) {
        return next(new Error("Authentication error: Invalid token"));
      }

      // Attach user data to socket (handle both 'id' and 'userId' from JWT)
      socket.data.userId = decoded.userId || decoded.id;
      socket.data.userType = decoded.userType || decoded.role;
      socket.data.email = decoded.email;
    

      if (!socket.data.userId) {
        console.error("❌ No userId found in decoded token");
        return next(new Error("Authentication error: Invalid token payload"));
      }

      next();
    } catch (error: any) {
      console.error("❌ Socket authentication error:", error.message);
      next(new Error("Authentication error: Invalid token"));
    }
  });

  // Connection handler
  io.on("connection", (socket: IAuthenticatedSocket) => {
    const userId = socket.data.userId;

    if (!userId) {
      console.error("Socket connected without userId");
      socket.disconnect();
      return;
    }

    console.log(`✅ User connected: ${userId} (Socket: ${socket.id})`);

    // Add user to online users
    onlineUsers.set(socket.id, {
      userId,
      socketId: socket.id,
    });

    // Notify user they're online
    socket.emit("connected", {
      success: true,
      userId,
      socketId: socket.id,
      message: "Connected successfully",
    });

    // Tell only the people this user chats with that they are now online
    getChatPartnerIds(userId)
      .then((partnerIds) => {
        for (const socketId of socketsOf(partnerIds)) io.to(socketId).emit("user_online", { userId });
      })
      .catch(() => undefined);

    // Register message socket handlers
    messageSocketHandlers(socket, io, onlineUsers);

    // Handle errors
    socket.on("error", (error: Error) => {
      console.error(`Socket error for user ${userId}:`, error.message);
      socket.emit("error", {
        message: error.message || "An error occurred",
      });
    });

    // Handle disconnection
    socket.on("disconnect", (reason: string) => {
      console.log(`❌ User disconnected: ${userId} (Reason: ${reason})`);

      // Remove user from online users
      onlineUsers.delete(socket.id);

      // Tell only the people this user chats with that they are now offline
      getChatPartnerIds(userId)
        .then((partnerIds) => {
          for (const socketId of socketsOf(partnerIds)) io.to(socketId).emit("user_offline", { userId });
        })
        .catch(() => undefined);
    });

    // Handle manual disconnect request
    socket.on("manual_disconnect", () => {
      console.log(`🔌 User manually disconnected: ${userId}`);
      socket.disconnect();
    });

    // Ping-pong for connection health check
    socket.on("ping", (callback?: Function) => {
      if (callback) {
        callback({ pong: true, timestamp: Date.now() });
      } else {
        socket.emit("pong", { timestamp: Date.now() });
      }
    });

    // Get online users
    // Only people this user has a chat with are listed (not every signed-in user)
    socket.on("get_online_users", async (callback?: Function) => {
      let onlineUserIds: string[] = [];
      try {
        const partners = await getChatPartnerIds(userId);
        onlineUserIds = [...new Set(Array.from(onlineUsers.values()).map((user) => user.userId))].filter((id) => partners.includes(id));
      } catch (error) {
        console.error("Could not read online users");
      }

      const response = {
        success: true,
        onlineUsers: onlineUserIds,
        count: onlineUserIds.length,
      };

      if (callback) {
        callback(response);
      } else {
        socket.emit("online_users", response);
      }
    });
  });

  // Handle global errors
  io.engine.on("connection_error", (err: any) => {
    console.error("Socket.IO connection error:", {
      message: err.message,
      code: err.code,
      context: err.context,
    });
  });

  console.log("🚀 Socket.IO initialized successfully");
};

export default socketInit;
