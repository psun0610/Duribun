import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const controlSources = {
    Button: 'src/components/ui/Button/Button.tsx',
    Input: 'src/components/ui/Field/Input.tsx',
    Select: 'src/components/ui/Field/Select.tsx',
    Textarea: 'src/components/ui/Field/Textarea.tsx',
};

const restrictNativeControls = file => ({
    files: [file],
    rules: {
        'no-restricted-syntax': [
            'error',
            ...Object.entries(controlSources)
                .filter(([, source]) => source !== file)
                .map(([component]) => ({
                    selector: `JSXOpeningElement[name.name="${component.toLowerCase()}"]`,
                    message: `공통 UI의 <${component}> 컴포넌트를 사용하세요.`,
                })),
        ],
    },
});

const eslintConfig = [
    ...nextVitals,
    ...nextTs,
    restrictNativeControls('src/**/*.{js,jsx,mjs,cjs,ts,tsx}'),
    ...Object.values(controlSources).map(restrictNativeControls),
];

export default eslintConfig;
