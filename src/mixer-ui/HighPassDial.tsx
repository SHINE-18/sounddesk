import { CONTROL_RANGES } from '../audio/fxPresets';
import { Dial } from '../components/Dial';

export function HighPassDial({ label, value, onChange }: {
  label: string;
  value: number;
  onChange: (hz: number) => void;
}) {
  const { min, max, step } = CONTROL_RANGES.eqHpfHz;
  return <Dial cap="blue" {...{ label, value, min, max, step, onChange }} reset={min} text={value+' Hz'}/>;
}
