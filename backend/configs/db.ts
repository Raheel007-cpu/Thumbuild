import mongoose from 'mongoose';

type MongooseCache = {
    conn: typeof mongoose | null;
    promise: Promise<typeof mongoose> | null;
};

const globalForMongoose = globalThis as typeof globalThis & {
    __mongooseCache?: MongooseCache;
};

const cached: MongooseCache = globalForMongoose.__mongooseCache ?? {
    conn: null,
    promise: null,
};
globalForMongoose.__mongooseCache = cached;

/**
 * Connects to MongoDB and caches the active connection across serverless invocations.
 */
const connectDB = async (): Promise<typeof mongoose> => {
    if (cached.conn && mongoose.connection.readyState === 1) {
        return cached.conn;
    }

    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
        throw new Error('MONGODB_URI environment variable is not defined');
    }

    if (!cached.promise) {
        if (mongoose.connection.listenerCount('connected') === 0) {
            mongoose.connection.on('connected', () => console.log('MongoDB connected'));
        }

        cached.promise = mongoose
            .connect(mongoUri, {
                serverSelectionTimeoutMS: 5000,
                bufferCommands: false,
            })
            .then((m) => {
                cached.conn = m;
                return m;
            })
            .catch((error) => {
                // Reset so subsequent requests can retry connecting
                cached.promise = null;
                cached.conn = null;
                console.error('Error connecting to MongoDB:', error);
                throw error;
            });
    }

    return cached.promise;
};

export default connectDB;