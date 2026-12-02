// client/src/components/Feed.jsx
//
// Loads page 1 of the published feed. A failed response or a network
// error shows an alert instead of leaving "Loading posts..." on screen.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PostCard } from "./PostCard";

const LOAD_ERROR = "Couldn't load posts. Please try again.";

export function Feed() {
  const [posts, setPosts] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadPosts() {
      try {
        const res = await fetch("/api/posts?page=1");
        if (!res.ok) throw new Error(`Feed request failed with ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data?.posts)) throw new Error("Feed response had no posts array");
        if (!cancelled) setPosts(data.posts);
      } catch {
        if (!cancelled) setErrorMessage(LOAD_ERROR);
      }
    }

    loadPosts();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Feed</h1>

      {errorMessage && (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage}
        </p>
      )}

      {!errorMessage && posts === null && <p className="text-gray-500">Loading posts...</p>}

      {posts !== null && posts.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-500">No posts yet.</p>
          <Link to="/write" className="text-indigo-600 underline">Write the first one</Link>
        </div>
      )}

      {posts !== null && posts.length > 0 && (
        <ul className="space-y-6">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </ul>
      )}
    </div>
  );
}
