import { User } from 'lucide-react';

interface AuthorCardProps {
  author: string;
  date: string;
}

export function AuthorCard({ author, date }: AuthorCardProps) {
  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' });
  };

  const readingTime = 5;

  return (
    <div className="flex items-center gap-3 mb-6">
      <div className="bg-gradient-to-br from-brand-accent/20 to-yellow-200/20 rounded-full p-2">
        <User className="h-5 w-5 text-brand-accent" />
      </div>
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <span className="font-semibold text-gray-900">{author}</span>
        <span>•</span>
        <span>{formatDate(date)}</span>
        <span>•</span>
        <span>{readingTime} min read</span>
      </div>
    </div>
  );
}
