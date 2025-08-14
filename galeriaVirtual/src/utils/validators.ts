// Expresión regular para validar correos electrónicos
export const emailRegex = /^[\w.-]+@[a-zA-Z\d.-]+\.[A-Za-z]{2,}$/;

// Valida si una contraseña es fuerte:
// Al menos 8 caracteres, una mayúscula y un número
export function isStrongPassword(password: string): boolean {
    return (
        typeof password === 'string' &&
        password.length >= 8 &&
        /[A-Z]/.test(password) && // Al menos una letra mayúscula
        /\d/.test(password)       // Al menos un dígito
    );
}
