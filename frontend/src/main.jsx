/**
 * @file main.jsx
 * @description Application entry point and root configuration
 * @module main
 * 
 * Initializes the React application with Redux store provider, React Router,
 * Google OAuth provider for authentication, and toast notifications.
 * Configures the root element and renders the main App component with
 * all necessary context providers wrapped around it.
 */

import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { BrowserRouter } from 'react-router-dom'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import rootReducer from './reducer/index';
import { Toaster } from 'react-hot-toast'
import { GoogleOAuthProvider } from '@react-oauth/google'




const store = configureStore({
  reducer: rootReducer
});

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || import.meta.env.VITE_REACT_APP_GOOGLE_CLIENT_ID || '';

ReactDOM.createRoot(document.getElementById('root')).render(
  <GoogleOAuthProvider clientId={googleClientId}>
    <BrowserRouter>
      <Provider store={store}>
        <React.StrictMode>
          <App />
          <Toaster />
        </React.StrictMode>
      </Provider>
    </BrowserRouter>
  </GoogleOAuthProvider>
)
