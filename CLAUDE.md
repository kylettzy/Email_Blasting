# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is an email marketing and automation SaaS platform where users can:
- Create accounts and log in securely
- Manage contacts/subscribers
- Create and send personalized marketing emails
- Send emails individually to each recipient (privacy-focused)
- Automatically personalize emails using recipient data
- Create automated email responders/sequences
- Track email campaign performance
- Manage email sending settings
- Ensure compliance with email marketing regulations (GDPR, CAN-SPAM, etc.)

## Technology Stack

**Frontend**: React + TypeScript + Tailwind CSS
- Vite for fast development builds
- Headless UI for accessible components
- Heroicons for iconography
- React Router for client-side routing

**Backend**: NestJS (Node.js framework) + TypeScript
- PostgreSQL database with TypeORM ORM
- JWT authentication with HTTP-only cookies
- RESTful API design
- Modular architecture with separate modules for each feature

**Key Features Implemented**:
- User authentication (register/login)
- User entity with secure password handling
- Contact management entity
- Database configuration with TypeORM
- Modular structure (users, auth, contacts modules)
- Environment configuration

## Project Structure

```
visible-marketing/
├── frontend/                 # React frontend application
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   │   ├── ui/           # Primitive UI elements (Button, etc.)
│   │   │   ├── HeroSection.tsx
│   │   │   ├── FeaturesSection.tsx
│   │   │   ├── TestimonialsSection.tsx
│   │   │   ├── PricingSection.tsx
│   │   │   └── CTASection.tsx
│   │   ├── pages/            # Page components
│   │   │   └── Home.tsx
│   │   ├── routes.tsx        # Application routing
│   │   ├── App.tsx           # Root application component
│   │   └── index.css         # Tailwind CSS imports
│   ├── public/               # Static assets
│   ├── index.html            # HTML template
│   ├── package.json          # Frontend dependencies
│   ├── tailwind.config.js    # Tailwind configuration
│   ├── postcss.config.js     # PostCSS configuration
│   └── tsconfig.json         # TypeScript configuration
│
└── backend/                  # NestJS backend application
    ├── src/
    │   ├── auth/             # Authentication module
    │   │   ├── dto/          # Data transfer objects
    │   │   ├── jwt.strategy.ts
    │   │   ├── auth.controller.ts
    │   │   ├── auth.service.ts
    │   │   └── auth.module.ts
    │   ├── contacts/         # Contact management module
    │   │   ├── contact.entity.ts
    │   │   ├── contacts.controller.ts
    │   │   ├── contacts.service.ts
    │   │   └── contacts.module.ts
    │   ├── users/            # User management module
    │   │   ├── user.entity.ts
    │   │   ├── dto/          # Data transfer objects
    │   │   ├── users.controller.ts
    │   │   ├── users.service.ts
    │   │   └── users.module.ts
    │   ├── database/         # Database configuration
    │   │   ├── database.providers.ts
    │   │   └── database.module.ts
    │   ├── app.controller.ts
    │   ├── app.service.ts
    │   ├── app.module.ts
    │   └── main.ts           # Application entry point
    ├── .env.example          # Environment variables template
    ├── package.json          # Backend dependencies
    └── tsconfig.json         # TypeScript configuration
```

## Development Commands

### Frontend
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

### Backend
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

## Database Setup

1. Install and start PostgreSQL
2. Create a database: `createdb email_marketing`
3. Copy `.env.example` to `.env` and configure database credentials
4. Run the backend to automatically synchronize entities (development only)

## API Endpoints (Implemented So Far)

**Authentication**:
- POST `/auth/register` - Register a new user
- POST `/auth/login` - Login user and receive JWT token
- GET `/auth/profile` - Get current user profile (requires auth)

**Users** (coming soon):
- CRUD operations for user management

**Contacts** (coming soon):
- CRUD operations for contact management
- Contact segmentation and tagging

## Next Steps for Development

1. Complete the contacts module with controller and service
2. Implement campaigns module for email creation and sending
3. Add automations module for email sequences
4. Create analytics/dashboard modules
5. Implement email sending integration (SendGrid/Mailgun/SMTP)
6. Add frontend pages for dashboard, contact management, campaign builder
7. Implement form validation with React Hook Form and Zod
8. Add state management with React Query
9. Create responsive design for all pages
10. Add comprehensive testing

## Security Considerations

- Passwords are hashed using bcrypt before storage
- JWT tokens are used for authentication with proper expiration
- Input validation using class-validator (backend) and Zod (frontend planned)
- Environment variables for sensitive configuration
- CORS configuration planned for production
- Rate limiting planned for authentication endpoints

## Code Quality Standards

- TypeScript strict mode enabled
- ESLint and Prettier configured (to be added)
- Modular, maintainable code structure
- Descriptive variable and function names
- Components follow single responsibility principle
- Database entities follow normalization principles