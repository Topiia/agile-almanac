# PWA Testing Guide

This document explains how to test the Progressive Web App (PWA) functionality of Agile Almanac.

## Requirements Validated

This PWA implementation validates the following requirements:
- **13.1**: Valid PWA manifest file with application metadata
- **13.2**: Service Worker implementation for caching static assets
- **13.3**: Offline content serving from cache
- **13.4**: Service Worker registration on application load

## Testing the PWA Functionality

### 1. Build the Application

```bash
cd client
npm run build
npm run preview
```

### 2. Test Manifest File

1. Open the application in Chrome/Edge
2. Open DevTools (F12)
3. Go to the "Application" tab
4. Click on "Manifest" in the left sidebar
5. Verify the manifest displays:
   - Name: "Agile Almanac - Task Management"
   - Short name: "Agile Almanac"
   - Theme color: #3b82f6
   - Icons (192x192 and 512x512)

### 3. Test Service Worker Registration

1. In DevTools, go to "Application" > "Service Workers"
2. Verify a service worker is registered for the origin
3. Check the status shows "activated and is running"
4. Verify the source points to `/service-worker.js`

### 4. Test Offline Functionality

1. With the app loaded, go to DevTools > "Application" > "Service Workers"
2. Check the "Offline" checkbox
3. Refresh the page
4. Verify the app still loads (cached content)
5. Verify the offline indicator appears at the top of the page
6. Try navigating between cached pages
7. Uncheck "Offline" and verify the online indicator disappears

### 5. Test Cache Storage

1. In DevTools, go to "Application" > "Cache Storage"
2. Verify you see caches named:
   - `agile-almanac-v1` (static assets)
   - `agile-almanac-runtime-v1` (runtime cache)
3. Expand the caches to see cached files

### 6. Test Install Prompt

1. Open the app in Chrome on desktop
2. If you haven't installed it before, you should see an install prompt in the bottom-right
3. Click "Install" to test the installation flow
4. Verify the app opens in a standalone window
5. Check that it appears in your OS's app list

### 7. Test on Mobile

1. Open the app on a mobile device (Android/iOS)
2. In Chrome (Android) or Safari (iOS), look for "Add to Home Screen" option
3. Add the app to your home screen
4. Launch the app from the home screen
5. Verify it opens in standalone mode (no browser UI)
6. Test offline functionality by enabling airplane mode

## Expected Behavior

### Online Mode
- App loads normally
- All API calls work
- Real-time updates function
- No offline indicator visible

### Offline Mode
- Yellow offline indicator appears at top
- Cached pages load successfully
- API calls fail gracefully with offline message
- Navigation between cached pages works
- Real-time updates are queued

### Service Worker Updates
- When a new version is deployed, users see an update prompt
- Clicking "OK" refreshes the app with new content
- Old caches are automatically cleaned up

## Troubleshooting

### Service Worker Not Registering
- Check browser console for errors
- Verify you're using HTTPS or localhost
- Clear browser cache and reload
- Check that `service-worker.js` is accessible at the root

### Offline Mode Not Working
- Verify Service Worker is activated
- Check Cache Storage contains files
- Ensure you're testing with the built version (not dev server)
- Try hard refresh (Ctrl+Shift+R) to update Service Worker

### Install Prompt Not Showing
- PWA install prompts have specific criteria
- Must be served over HTTPS
- Must have valid manifest
- Must have registered Service Worker
- User must have visited the site at least once
- Some browsers suppress the prompt if recently dismissed

## Notes

- Service Workers only work over HTTPS (or localhost for development)
- The dev server (`npm run dev`) may not fully support Service Workers
- Always test PWA features with the production build (`npm run build` + `npm run preview`)
- Icon files are placeholders - replace with actual PNG images for production
