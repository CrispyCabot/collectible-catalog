import { MAX_PHOTOS_PER_ITEM } from './items.js';
import type { Plan } from './Plan.js';
import type { PlanFeatures } from './PlanFeatures.js';
import type { PlanLimits } from './PlanLimits.js';

const MB = 1024 * 1024;

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: {
    collections: 1,
    itemsPerCollection: 5000,
    images: 10,
    uploadBytes: 10 * MB,
    uploadsPerHour: 30,
    photosPerItem: 1,
    imageMaxEdgePx: 1600,
  },
  pro: {
    collections: 100,
    itemsPerCollection: 5000,
    images: 1000,
    uploadBytes: 25 * MB,
    uploadsPerHour: 150,
    photosPerItem: MAX_PHOTOS_PER_ITEM,
    imageMaxEdgePx: 2400,
  },
};

export const PLAN_FEATURES: Record<Plan, PlanFeatures> = {
  free: { collectionThemes: false },
  pro: { collectionThemes: true },
};

export const PLAN_NAMES: Record<Plan, string> = { free: 'Free', pro: 'Pro' };
