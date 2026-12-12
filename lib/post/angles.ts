import type { ScrollsPost } from "@/lib/types/scrolls";

export function anglesPostID(post: ScrollsPost): string | null {
  return post.anglesPostID ?? post.angles_post_id ??
    (post.type === "angles" ? (post.rescrollOrigin ?? post.rescroll_origin)?.postID ?? post.id : null);
}
