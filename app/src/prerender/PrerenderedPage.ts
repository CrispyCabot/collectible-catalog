import type { ReactNode } from 'react';

export interface PrerenderedPage {
  path: string;
  title: string;
  description: string;
  content: ReactNode;
  describesApp: boolean;
}
