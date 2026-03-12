# Agile Almanac Client

React + TypeScript frontend for the Agile Almanac task management system.

## Tech Stack

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Redux Toolkit** - State management
- **Axios** - HTTP client
- **Tailwind CSS** - Styling
- **Socket.IO Client** - Real-time updates
- **React Helmet** - SEO meta tags
- **React Router** - Navigation

## Project Structure

```
client/
├── src/
│   ├── components/     # Reusable UI components
│   ├── pages/          # Page components
│   ├── store/          # Redux store and slices
│   │   └── slices/     # Redux slices (auth, workspaces, tasks)
│   ├── services/       # API service utilities
│   ├── hooks/          # Custom React hooks
│   ├── types/          # TypeScript type definitions
│   ├── App.tsx         # Root component
│   ├── main.tsx        # Application entry point
│   └── index.css       # Global styles with Tailwind
├── public/             # Static assets
└── dist/               # Production build output
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm

### Installation

```bash
cd client
npm install
```

### Environment Variables

Create a `.env` file in the client directory:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### Development

```bash
npm run dev
```

The app will be available at `http://localhost:3000`

### Build

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

## Features

### Redux Store

The application uses Redux Toolkit with three main slices:

- **auth**: User authentication state (user, token, isAuthenticated)
- **workspaces**: Workspace management (items, current, loading)
- **tasks**: Task management (items, loading)

### API Services

All API calls are centralized in the `services/` directory:

- **api.ts**: Base axios configuration with JWT token injection
- **authService.ts**: Authentication endpoints (register, login, logout, password reset)
- **workspaceService.ts**: Workspace CRUD operations
- **taskService.ts**: Task CRUD operations and file uploads

### Custom Hooks

- **useRedux.ts**: Typed Redux hooks (useAppDispatch, useAppSelector)

### Tailwind Theme

Custom color palette configured:
- Primary colors (blue shades)
- Secondary colors (purple shades)

## API Integration

The axios instance automatically:
- Injects JWT tokens from Redux store into request headers
- Handles 401 authentication errors
- Provides consistent error handling

## Development Guidelines

1. Use typed Redux hooks (`useAppDispatch`, `useAppSelector`) instead of plain hooks
2. Import types from `types/index.ts` for consistency
3. Use the centralized API services for all HTTP requests
4. Follow the existing component structure and naming conventions
