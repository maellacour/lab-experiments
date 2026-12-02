import regionNames from "./region-names.json";

// Readable names for the Destrieux atlas labels, used in hover labels and the
// lists of regions. The names and their review status are in
// region-names.json.
export const destrieuxNames: { names: Record<string, string> } = regionNames;

export const lobeNames: Record<string, string> = regionNames.lobes;
