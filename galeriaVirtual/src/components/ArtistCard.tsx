

interface Artist {
    id: string;
    name: string;
    location: string;
    avatarUrl: string;
}
const isTrustedUrl = (url: string) =>
    url.startsWith('/avatars/');

export function ArtistCard({ artist }: { artist: Artist }) {

    return (
        <div className="flex items-center gap-4 p-4 border rounded-lg w-64 select-none pointer-events-none">
            <img
                src={isTrustedUrl(artist.avatarUrl) ? artist.avatarUrl : '/default-avatar.png'}
                alt={artist.name}
                className="w-14 h-14 rounded-full object-cover"
            />
            <div>
                <h4 className="font-medium">
                    {String(artist.name).replace(/[<>]/g, '')}
                </h4>
                <p className="text-xs italic">
                    {String(artist.location).replace(/[<>]/g, '')}
                </p>
            </div>
        </div>
    );
}


