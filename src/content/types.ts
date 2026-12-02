// Every drafted text carries `reviewed`. It stays false until Maël has read
// and approved the wording. Nothing in the UI shows it; search the content
// files for `reviewed: false` to list what is still a draft.
export type Reviewable = { reviewed: boolean };
