import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

// Make sure this runs AFTER the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  const rootElement = document.getElementById('root');
  
  if (!rootElement) {
    console.error('Error: No element with id "root" found in HTML');
    // Create the root element if it doesn't exist
    const newRoot = document.createElement('div');
    newRoot.id = 'root';
    document.body.appendChild(newRoot);
    ReactDOM.createRoot(newRoot).render(<App />);
  } else {
    ReactDOM.createRoot(rootElement).render(<App />);
  }
});