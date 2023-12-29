import { MeshStandardMaterial, MeshLambertMaterial } from "three";

type Materials = {
    [key: string]: MeshLambertMaterial;
}

const emissive: string = "#333333";

export const materials: Materials = {
    white: new MeshLambertMaterial({ emissive: emissive, name: "White", color: "#FFFFFF" }),
    black: new MeshLambertMaterial({ emissive: emissive, name: "Black", color: "#111111" })
};