import Link from 'next/link';
import { useLocale } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Post } from '@/domain/posts';
import { postPath } from '@/domain/routes';
import { snippet } from '@/domain/snippet';

export function PostCard({ post }: { post: Post }) {
  const locale = useLocale();
  return (
    <Card className="relative h-full hover:ring-ring">
      <CardHeader>
        <CardTitle>
          <h2>
            {/* The link covers the whole card. */}
            <Link
              href={postPath(post.id, locale)}
              className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-foreground"
            >
              {post.title}
            </Link>
          </h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground">{snippet(post.body)}</p>
      </CardContent>
    </Card>
  );
}
