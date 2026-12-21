/** Was der Desktop-Rahmen (desktop/preload.cjs) dem Spiel anbietet. Im Browser gibt es ihn nicht. */
export interface DisplaySettings {
  fullscreen: boolean;
  /** Größe im Fenstermodus. */
  width: number;
  height: number;
  /** Gewünscht; wirkt nach einem Neustart, weil Chromium es nur beim Start liest. */
  vsync: boolean;
  /** Was gerade gilt. */
  vsyncActive: boolean;
}
export interface DesktopApi {
  readonly isDesktop: true;
  readonly platform: string;
  display: { get(): DisplaySettings; set(p: Partial<DisplaySettings>): void };
  relaunch(): void;
  quit(): void;
}
export const WINDOW_SIZES = ['1280x720', '1600x900', '1920x1080', '2560x1440', '1280x800'];

export function getDesktop(): DesktopApi | null {
  const d = typeof window !== 'undefined' ? (window as unknown as { desktop?: DesktopApi }).desktop : undefined;
  return d?.isDesktop ? d : null;
}
