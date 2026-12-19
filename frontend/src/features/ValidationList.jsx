export function ValidationList({ errors }) {
  if (!errors?.length) {
    return <p className="text-sm text-success">All safety checks passed.</p>;
  }
  return (
    <ul className="space-y-1 text-sm text-danger">
      {errors.map((error) => (
        <li key={`${error.rule}-${error.message}`}>{error.message}</li>
      ))}
    </ul>
  );
}
