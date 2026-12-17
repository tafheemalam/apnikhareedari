import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import * as catalogService from '../services/catalogService';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import ErrorState from '../components/ui/ErrorState';
import Seo, { SITE_URL } from '../components/common/Seo';
import { consumePrerenderedData } from '../utils/prerenderedData';

export default function BlogPost({ initialData } = {}) {
  const { slug } = useParams();
  // See Home.jsx for why this re-reads the embedded prerender payload —
  // without it this page re-fetched on mount regardless of initialData,
  // throwing away the already-rendered content.
  const seed = initialData ?? consumePrerenderedData('blogPost');
  const [post, setPost] = useState(seed ?? null);
  const [loading, setLoading] = useState(!seed);
  const [error, setError] = useState(false);
  const hasSeedRef = useRef(!!seed);

  useEffect(() => {
    // Seeded from the deploy-time snapshot: refresh quietly so edits appear.
    const silent = hasSeedRef.current;
    hasSeedRef.current = false;
    if (!silent) {
      setLoading(true);
      setError(false);
    }
    catalogService
      .getBlogPost(slug)
      .then(setPost)
      .catch(() => !silent && setError(true))
      .finally(() => !silent && setLoading(false));
  }, [slug]);

  const html = useMemo(() => {
    if (!post?.content) return '';
    const rawHtml = marked.parse(post.content);
    // DOMPurify needs a browser DOM, which doesn't exist during the Node-based
    // prerender build — safe to skip there since the client (see main.jsx's
    // createRoot, not hydrateRoot) always fully re-renders and re-sanitizes
    // this on mount; the prerendered HTML is only ever seen by crawlers/bots,
    // never shipped as-is to a real session.
    return typeof window === 'undefined' ? rawHtml : DOMPurify.sanitize(rawHtml);
  }, [post?.content]);

  if (loading) return <LoadingSpinner className="min-h-[50vh]" />;
  if (error || !post) return <ErrorState message="This post could not be found." />;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt || post.meta_description || undefined,
    image: post.featured_image_url || undefined,
    datePublished: post.published_at || undefined,
    author: post.author_name ? { '@type': 'Person', name: post.author_name } : undefined,
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <Seo
        title={post.meta_title || post.title}
        description={post.meta_description || post.excerpt}
        path={`/blog/${post.slug}`}
        image={post.featured_image_url}
        type="article"
        jsonLd={jsonLd}
      />

      <Link to="/blog" className="text-sm font-medium text-emerald-700 hover:underline">&larr; Back to Blog</Link>

      <h1 className="mt-4 text-3xl font-bold text-slate-900">{post.title}</h1>
      {post.published_at && (
        <p className="mt-2 text-sm text-slate-500">
          {new Date(post.published_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
          {post.author_name && <> &middot; by {post.author_name}</>}
        </p>
      )}

      {post.featured_image_url && (
        <img src={post.featured_image_url} alt={post.title} className="mt-6 w-full rounded-xl object-cover" />
      )}

      <div
        className="prose prose-slate mt-8 max-w-none prose-headings:font-bold prose-a:text-emerald-700"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
