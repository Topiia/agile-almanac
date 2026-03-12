# Agile Almanac - Task Management System

An enterprise-grade, full-stack collaborative task management application built with the MERN stack and TypeScript.

## Project Structure

```
/
├── client/                 # React frontend application
│   ├── public/            # Static assets
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── pages/         # Page components
│   │   ├── store/         # Redux store and slices
│   │   ├── services/      # API services
│   │   ├── hooks/         # Custom React hooks
│   │   ├── types/         # TypeScript type definitions
│   │   └── App.tsx        # Main App component
│   └── package.json
│
├── server/                # Node.js backend application
│   ├── src/
│   │   ├── models/        # Mongoose models
│   │   ├── controllers/   # Request handlers
│   │   ├── routes/        # API routes
│   │   ├── middleware/    # Express middleware
│   │   ├── services/      # Business logic services
│   │   ├── utils/         # Utility functions
│   │   ├── config/        # Configuration files
│   │   └── server.ts      # Server entry point
│   ├── uploads/           # File upload directory
│   └── package.json
│
├── .env                   # Environment variables
└── README.md
```

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- MongoDB (v6 or higher)
- npm or yarn

### Installation

1. Clone the repository
2. Copy `.env.example` to `.env` and configure your environment variables
3. Install server dependencies:
   ```bash
   cd server
   npm install
   ```
4. Install client dependencies:
   ```bash
   cd client
   npm install
   ```

### Running the Application

#### Development Mode

1. Start MongoDB (if running locally)
2. Start the server:
   ```bash
   cd server
   npm run dev
   ```
3. Start the client (in a new terminal):
   ```bash
   cd client
   npm run dev
   ```

The client will be available at `http://localhost:3000` and the server at `http://localhost:5000`.

#### Production Build

1. Build the server:
   ```bash
   cd server
   npm run build
   npm start
   ```
2. Build the client:
   ```bash
   cd client
   npm run build
   npm run preview
   ```

## Technology Stack

### Backend
- Node.js with TypeScript
- Express.js
- MongoDB with Mongoose
- JWT Authentication
- Socket.IO for real-time updates
- bcryptjs for password hashing
- Zod for validation

### Frontend
- React 18 with TypeScript
- Redux Toolkit for state management
- Tailwind CSS for styling
- Socket.IO Client for real-time updates
- React Helmet for SEO
- Vite for build tooling

## Features

- User authentication and authorization
- Workspace management
- Task creation and management
- Real-time collaboration via WebSockets
- File attachments
- PWA support
- Responsive design

## Environment Variables

See `.env.example` for required environment variables:

- `DB_URI`: MongoDB connection string
- `JWT_SECRET`: Secret key for JWT token generation
- `PORT`: Server port (default: 5000)
- `CORS_ORIGIN`: Allowed CORS origin (default: http://localhost:3000)
- `NODE_ENV`: Environment (development/production)

## License

ISC
