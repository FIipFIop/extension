export type AppShape = 'rounded' | 'square' | 'circle';
export type AppLayout = 'grid' | 'list' | 'dock';

export interface App {
  id: string;
  name: string;
  url: string;
  letter: string;
  bg: string;
  fg: string;
  faviconUrl?: string;
}

export interface Tweaks {
  iconSize: number;
  shape: AppShape;
  layout: AppLayout;
  columns: number;
  showLabels: boolean;
}
