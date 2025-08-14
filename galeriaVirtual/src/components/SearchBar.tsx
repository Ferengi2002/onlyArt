

interface Props {
    value: string;
    onChange: (v: string) => void;
}

export default function SearchBar({ value, onChange }: Props) {

    return (
        <input
            placeholder="Buscar por obra"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full md:w-80 px-4 py-2 border rounded focus:ring-2 focus:ring-indigo-500 text-sm"
            autoComplete="off"
            onContextMenu={(e) => e.preventDefault()}
        />
    );
}

