import { useState, useEffect } from 'react';

/**
 * Hook to wait for Electron API to be ready
 * @returns Whether Electron API is available
 */
export function useElectronAPI(): boolean {
  const [isReady, setIsReady] = useState<boolean>(() => {
    // Check if we're in Electron and API is available
    return typeof window !== 'undefined' &&
           typeof window.electronAPI !== 'undefined';
  });

  useEffect(() => {
    let checkAttempts = 0;
    const maxAttempts = 50; // 5 seconds max

    const checkAPI = async () => {
      checkAttempts++;

      // If API is available, test it
      if (typeof window !== 'undefined' && window.electronAPI) {
        try {
          // Try to call ping to verify it's working
          const result = await window.electronAPI.ping();
          if (result === 'pong') {
            console.log('[useElectronAPI] Electron API is ready!');
            setIsReady(true);
            return true;
          }
        } catch (error) {
          console.log('[useElectronAPI] API exists but not ready yet:', error);
        }
      }

      // If max attempts reached, give up
      if (checkAttempts >= maxAttempts) {
        console.warn('[useElectronAPI] Max attempts reached, giving up');
        return false;
      }

      return false;
    };

    // Try immediate check
    checkAPI();

    // Then poll every 100ms
    const checkInterval = setInterval(async () => {
      const success = await checkAPI();
      if (success) {
        clearInterval(checkInterval);
      }
    }, 100);

    // Listen for custom event from preload
    const handleAPIReady = () => {
      console.log('[useElectronAPI] Received electronAPIReady event');
      setIsReady(true);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('electronAPIReady', handleAPIReady as EventListener);
    }

    // Set a timeout in case something goes wrong
    const timeout = setTimeout(() => {
      clearInterval(checkInterval);
      if (typeof window !== 'undefined' && !isReady) {
        console.warn('[useElectronAPI] Electron API did not become available within 5 seconds');
        console.warn('[useElectronAPI] This might be expected if running in a regular browser');
      }
    }, 5000);

    return () => {
      clearInterval(checkInterval);
      clearTimeout(timeout);
      if (typeof window !== 'undefined') {
        window.removeEventListener('electronAPIReady', handleAPIReady as EventListener);
      }
    };
  }, []);

  return isReady;
}
