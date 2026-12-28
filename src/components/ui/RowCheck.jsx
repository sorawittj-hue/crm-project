/** A checkbox at the start of a table row. The whole cell around the box can be pressed. */
export default function RowCheck({ label, checked, onChange }) {
  return (
    <label className="-ml-2 grid h-8 w-8 cursor-pointer place-items-center touch:h-11 touch:w-11">
      <input type="checkbox" aria-label={label} className="block h-4 w-4" checked={checked} onChange={onChange} />
    </label>
  );
}
