// Every drafted text carries `reviewed`. It stays false until Maël has read
// and approved the wording; in development a "needs review" badge shows next
// to it (see components/review-badge.tsx).
export type Reviewable = { reviewed: boolean };
