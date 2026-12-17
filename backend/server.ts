import dns from "node:dns/promises";
import express, { NextFunction, Request, RequestHandler, Response } from 'express';
import cors from 'cors';
import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from './configs/db.js';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import AuthRouter from "./routes/AuthRoutes.js";
import ThumbnailRouter from "./routes/ThumbnailRoutes.js";
import UserRouter from "./routes/UserRoutes.js";

if (!process.env.VERCEL) {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
}

declare module 'express-session' {
    interface SessionData {
        isLoggedIn: boolean;
        userId: string;
    }
}

const app = express();

app.use(cors({
    origin: ['http://localhost:5173', 'http://localhost:3000', 'https://thumbuild-ff1i.vercel.app'],
    credentials: true
}));

app.set('trust proxy', 1);

app.use(express.json());

let sessionMiddleware: RequestHandler | null = null;

const getSessionMiddleware = (): RequestHandler => {
    if (!sessionMiddleware) {
        sessionMiddleware = session({
            secret: process.env.SESSION_SECRET as string,
            resave: false,
            saveUninitialized: false,
            cookie: {
                maxAge: 1000 * 60 * 60 * 24 * 7,
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
                path: '/'
            },
            store: MongoStore.create({
                client: mongoose.connection.getClient(),
                collectionName: 'sessions'
            })
        });
    }
    return sessionMiddleware;
};

// Ensure database is connected before initializing sessions or running API routes
app.use('/api', async (req: Request, res: Response, next: NextFunction) => {
    try {
        await connectDB();
        getSessionMiddleware()(req, res, next);
    } catch (error: any) {
        console.error('Database connection failed:', error);
        res.status(500).json({
            message: 'Database connection failed. Please check MONGODB_URI and MongoDB Atlas network access.',
        });
    }
});

app.get('/', (req: Request, res: Response) => {
    res.send('Server is Live!');
});
app.use('/api/auth', AuthRouter);
app.use('/api/thumbnail', ThumbnailRouter);
app.use('/api/user', UserRouter);

const port = process.env.PORT || 3000;

if (!process.env.VERCEL) {
    app.listen(port, () => {
        console.log(`Server is running at http://localhost:${port}`);
    });
}

export default app;