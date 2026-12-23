export type HostCameraMode = 'camera' | 'dp';

// Session-local preference. No React state or LiveKit reconnects.
let currentMode: HostCameraMode = 'camera';

export function getHostCameraMode(): HostCameraMode {
  return currentMode;
}

export function setHostCameraMode(mode: HostCameraMode): void {
  currentMode = mode;
}

export function resetHostCameraMode(): void {
  currentMode = 'camera';
}