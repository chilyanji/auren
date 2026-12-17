import React from 'react';
import ReactDOM from 'react-dom/client';
import { Toaster } from 'react-hot-toast';

import AppRouter from './router/AppRouter.jsx';

// Order matters: tokens define the variables, base consumes them,
// utilities build on both. Component CSS is appended after these
// because components are imported further down the module graph.
import './styles/tokens.css';
import './styles/base.css';
import './styles/utilities.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppRouter />
    <Toaster
      position="bottom-center"
      toastOptions={{
        duration: 3200,
        style: {
          background: '#171412',
          color: '#f3ece3',
          fontFamily: "'Jost', sans-serif",
          fontSize: '0.875rem',
          fontWeight: 300,
          borderRadius: '3px',
          padding: '0.75rem 1rem',
        },
      }}
    />
  </React.StrictMode>
);