export const isLocalBlogPreview = import.meta.env.DEV;

export function shouldShowPost(draft: boolean) {
  return !draft || isLocalBlogPreview;
}
