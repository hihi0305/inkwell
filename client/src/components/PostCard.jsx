// client/src/components/PostCard.jsx
//
// Every value is rendered as text by React (never as HTML), which is what
// keeps a malicious post body inert - see PostCard.security.test.jsx.

function formatPublishedDate(publishedAt) {
  if (!publishedAt) return null;
  const date = new Date(publishedAt);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function PostCard({ post }) {
  const authorName = post.author?.displayName || "Unknown author";
  const publishedDate = formatPublishedDate(post.publishedAt);

  return (
    <li className="border-b border-gray-200 pb-4">
      <h2 className="text-xl font-semibold text-gray-900">{post.title}</h2>
      <p className="mt-1 text-sm text-gray-600">
        By {authorName}
        {publishedDate && (
          <>
            {" · "}
            <time dateTime={post.publishedAt}>{publishedDate}</time>
          </>
        )}
      </p>
      <p className="mt-1 text-gray-600 line-clamp-3">{post.body}</p>
    </li>
  );
}
