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
    <div className="bg-stone-50 border border-gray-200 rounded-lg p-6 my-12">
      <div className="flex items-center gap-4">
        <div className="bg-gradient-to-br from-brand-accent/20 to-yellow-200/20 rounded-full p-4">
          <User className="h-8 w-8 text-brand-accent" />
        </div>
        <div className="flex-grow">
          <p className="font-semibold text-gray-900">{author}</p>
          <p className="text-sm text-gray-600">
            {formatDate(date)} • {readingTime} min read
          </p>
        </div>
      </div>
    </div>
  );
}
