import type { CsvRow, DataFile } from "../types";

const sensorRows = (category: string, device: string, values: number[]): CsvRow[] =>
  values.map((value, index) => ({ Timestamp: index, Value: value, Category: category, Device: device }));

const sampleFile = (id: number, label: string, rows: CsvRow[]): DataFile => ({
  id,
  name: `${label}.csv`,
  label,
  fields: ["Timestamp", "Value", "Category", "Device"],
  rows,
});

export const SAMPLE_FILES: DataFile[] = [
  sampleFile(1, "sensor_data_north", [
    ...sensorRows("Living Room", "Sensor_A", [20.5, 21.2, 22.8, 21.5, 20.9, 22.1]),
    ...sensorRows("Kitchen", "Sensor_B", [18.2, 19.1, 20.5, 19.8, 18.5, 19.2]),
  ]),
  sampleFile(2, "sensor_data_south", [
    ...sensorRows("Office", "Sensor_C", [30.5, 31.2, 30.8, 31.5, 32.9, 33.1]),
    ...sensorRows("Bedroom", "Sensor_D", [25.2, 26.1, 27.5, 26.8, 25.5, 26.2]),
  ]),
];
