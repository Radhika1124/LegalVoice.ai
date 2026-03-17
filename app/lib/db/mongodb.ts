import { MongoClient, Db, ServerApiVersion } from 'mongodb';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const MONGODB_DB = process.env.MONGODB_DB || 'legalvoice';

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;
let connectionFailed = false;

/**
 * Connect to MongoDB database
 */
export async function connectToDatabase() {
  // If connection previously failed, don't keep trying
  if (connectionFailed) {
    return { client: null, db: null, error: true };
  }

  // Check the cached connection
  if (cachedClient && cachedDb) {
    return { client: cachedClient, db: cachedDb };
  }

  // Set the connection options
  const opts = {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
    connectTimeoutMS: 5000, // 5 seconds connection timeout
    socketTimeoutMS: 45000, // 45 seconds socket timeout
  };

  try {
    // Connect to cluster
    let client = new MongoClient(MONGODB_URI, opts);
    await client.connect();
    
    // Verify connection with a ping
    await client.db("admin").command({ ping: 1 });
    console.log("Connected successfully to MongoDB database");
    
    let db = client.db(MONGODB_DB);

    // Set cache
    cachedClient = client;
    cachedDb = db;

    connectionFailed = false;
    return { client, db };
  } catch (error) {
    console.error("MongoDB connection error:", error);
    
    // Mark connection as failed to prevent repeated attempts that will fail
    connectionFailed = true;
    
    // Return error flag instead of throwing an exception
    return { client: null, db: null, error: true };
  }
}

/**
 * Close MongoDB connection
 */
export async function closeConnection() {
  if (cachedClient) {
    await cachedClient.close();
    cachedClient = null;
    cachedDb = null;
    console.log("MongoDB connection closed");
  }
}

/**
 * Reset connection failed flag - can be used to retry connection after failure
 */
export function resetConnectionFailedFlag() {
  connectionFailed = false;
} 