import { useState } from 'react';
import { useFollowsSheet } from './useSalesSheet';

/** Whether a sale is already in the linked sales file. A sale of an earlier month normally is, until the person says otherwise. */
export function useInFile(usually) {
  const follows = useFollowsSheet();
  const [picked, setPicked] = useState(null);
  const inFile = picked ?? usually;
  return { waiting: follows && !inFile, field: { shown: follows, checked: inFile, onChange: setPicked } };
}
