import { Server, Socket } from "socket.io";
import { jwtHelper } from "../shared/util/jwtHelper";
import config from "../config";
import { Secret } from "jsonwebtoken";
import { messageSocketHandlers } from "../modules/message/message.socket";
import { userRoom } from "./emitToUser";
import { logger } from "../shared/logger/logger";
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

// Store online users with their socket IDs (one entry per connection)
export const onlineUsers = new Map<string, ISocketUser>();

/** True while the user still has at least one open connection. */
export const hasConnection = (userId: string): boolean => {
  for (const entry of onlineUsers.values()) if (entry.userId === userId) return true;
  return false;
};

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
        console.error("❌ Socket token has no userId");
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

    logger.debug(`✅ User connected: ${userId} (Socket: ${socket.id})`);

    // One room per user: services push live events (video / assessment / score updates) with emitToUser().
    socket.join(userRoom(userId));

    // A user can have several connections (tabs, devices). They come online with the first one.
    const wasOnline = hasConnection(userId);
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
    if (!wasOnline) {
      getChatPartnerIds(userId)
        .then((partnerIds) => {
          for (const id of partnerIds) io.to(userRoom(id)).emit("user_online", { userId });
        })
        .catch((error: Error) => logger.warn("Could not announce presence", { message: error.message }));
    }

    // Register message socket handlers
    messageSocketHandlers(socket, io);

    // Handle errors
    socket.on("error", (error: Error) => {
      console.error(`Socket error for user ${userId}:`, error.message);
      socket.emit("error", {
        message: error.message || "An error occurred",
      });
    });

    // Handle disconnection
    socket.on("disconnect", (reason: string) => {
      logger.debug(`❌ User disconnected: ${userId} (Reason: ${reason})`);

      // Remove this connection; the user is offline only when their last one has closed
      onlineUsers.delete(socket.id);
      if (!hasConnection(userId)) {
        getChatPartnerIds(userId)
          .then((partnerIds) => {
            for (const id of partnerIds) io.to(userRoom(id)).emit("user_offline", { userId });
          })
          .catch((error: Error) => logger.warn("Could not announce presence", { message: error.message }));
      }
    });

    // Handle manual disconnect request
    socket.on("manual_disconnect", () => {
      logger.debug(`🔌 User manually disconnected: ${userId}`);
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
        onlineUserIds = (await getChatPartnerIds(userId)).filter((id) => hasConnection(id));
      } catch (error) {
        logger.warn("Could not read online users");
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

  logger.debug("🚀 Socket.IO initialized successfully");
};

export default socketInit;
