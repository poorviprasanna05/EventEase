import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';

async function startServer() {
  try {
    await connectDB();
    console.log('Connected to MongoDB successfully.');

    const app = createApp();
    app.listen(env.PORT, () => {
      console.log(`EventEase API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    });
  } catch (error) {
    console.error('Failed to start EventEase server:', error.message);
    process.exit(1);
  }
}

startServer();
