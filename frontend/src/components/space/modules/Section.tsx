import React from "react";
import { MathUtils } from "three";
import { Float, Text } from "@react-three/drei";

const Section: React.FC = () => {
    return (
        <Float>
            <Text
                fontSize={1}
                color="white"
                position={[ - 8, 4, 2 ]}
                rotation={[ 0, MathUtils.degToRad(35), 0 ]}
                maxWidth={3}
            >
                Welcome to Anonymouse Space!!
            </Text>
        </Float>
    );
}

export default React.memo(Section);