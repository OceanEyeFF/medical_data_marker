/**
 * @json-editor/json-editor 类型声明
 */

declare module '@json-editor/json-editor' {
  export interface JSONEditorOptions {
    schema?: Record<string, any>;
    startval?: Record<string, any>;
    theme?: string;
    iconlib?: string;
    show_errors?: 'always' | 'change' | 'never' | 'interaction';
    disable_edit_json?: boolean;
    disable_properties?: boolean;
    disable_collapse?: boolean;
    prompt_before_delete?: boolean;
    use_default_values?: boolean;
    required_by_default?: boolean;
    [key: string]: any;
  }

  export interface FormValidationError {
    path: string;
    property: string;
    message: string;
    keyword?: string;
    params?: Record<string, any>;
  }

  export default class JSONEditor {
    constructor(container: HTMLElement, options: JSONEditorOptions);
    setValue(value: Record<string, any>): void;
    getValue(): Record<string, any>;
    validate(show_errors?: boolean): FormValidationError[];
    setSchema(schema: Record<string, any>): void;
    getSchema(): Record<string, any>;
    on(event: string, callback: (event: any) => void): void;
    off(event: string, callback?: (event: any) => void): void;
    destroy(): void;
    isEnabled(): boolean;
    enable(): void;
    disable(): void;
  }
}
