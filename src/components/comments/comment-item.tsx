import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Comment } from '@/domain/comments';

type CommentItemProps = { comment: Pick<Comment, 'name' | 'email' | 'body'> };

export function CommentItem({ comment }: CommentItemProps) {
  return (
    <li>
      <Card>
        <CardHeader>
          <CardTitle>
            <h3 className="wrap-anywhere">{comment.name}</h3>
          </CardTitle>
          <p className="wrap-anywhere text-muted-foreground">{comment.email}</p>
        </CardHeader>
        <CardContent>
          <p className="wrap-anywhere whitespace-pre-line">{comment.body}</p>
        </CardContent>
      </Card>
    </li>
  );
}
