import '@fontsource/lilita-one';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/700.css';
import './styles/theme.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConvexProvider } from 'convex/react';
import App from './App';
import { convexReactClient } from './lib/convexClient';

const tree = convexReactClient ? (
  <ConvexProvider client={convexReactClient}>
    <App />
  </ConvexProvider>
) : (
  <App />
);

createRoot(document.getElementById('root')!).render(<StrictMode>{tree}</StrictMode>);
