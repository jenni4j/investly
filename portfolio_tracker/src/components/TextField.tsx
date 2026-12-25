interface TextFieldProps {
  label: string;
  type: "email" | "password";
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
}

export default function TextField({ label, type, autoComplete, value, onChange }: TextFieldProps) {
  return (
    <label className="block font-semibold">
      {label}
      <input
        className="field mt-1 font-normal"
        type={type}
        autoComplete={autoComplete}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
