export function hasPermissionToDomain(domain: string): Promise<boolean> {
    return new Promise((resolve) => {
        chrome.permissions.contains({
            origins: [domain + '/*']
        }, (result) => {
            resolve(result);
        });
    });
}

export function hasPermissionToAllSubdomains(fullDomain: string): Promise<boolean> {
    return new Promise((resolve) => {
        try {
            const url = new URL(fullDomain);
            const domain = url.hostname;
            
            // Validate that domain is not empty and is a valid hostname
            if (!domain || domain.trim() === '' || domain === 'localhost' || domain.includes('..')) {
                console.warn(`Invalid or local domain for permissions: ${domain}`);
                resolve(false);
                return;
            }
            
            chrome.permissions.contains({
                origins: [`*://*.${domain}/*`]
            }, (result) => {
                resolve(result);
            });
        } catch (e) {
            console.error(`Invalid URL for permissions check: ${fullDomain}`, e);
            resolve(false);  // Rejecting might not be the best idea since this checks permissions
        }
    });
}

export function requestPermissionToDomain(domain: string): Promise<void> {
    return new Promise((resolve, reject) => {
        chrome.permissions.request({
            origins: [domain + '/*']
        }, (granted) => {
            if (granted) {
                resolve();
            } else {
                reject();
            }
        });
    });
}

export function requestPermissionToAllSubdomains(fullDomain: string): Promise<void> {
    return new Promise((resolve, reject) => {
        try {
            const url = new URL(fullDomain);
            const domain = url.hostname;
            
            // Validate that domain is not empty and is a valid hostname
            if (!domain || domain.trim() === '' || domain === 'localhost' || domain.includes('..')) {
                console.warn(`Invalid or local domain for permissions request: ${domain}`);
                reject(new Error(`Invalid domain: ${domain}`));
                return;
            }
            
            chrome.permissions.request({
                origins: [`*://*.${domain}/*`]
            }, (granted) => {
                if (granted) {
                    resolve();
                } else {
                    reject();
                }
            });
        } catch (e) {
            console.error(`Invalid URL for permissions request: ${fullDomain}`, e);
            reject(e);
        }
    });
}


export function revokePermissionAllSubdomains(fullDomain: string) {
    return new Promise((resolve, reject) => {
        try {
            const url = new URL(fullDomain);
            const domain = url.hostname;
            
            // Validate that domain is not empty and is a valid hostname
            if (!domain || domain.trim() === '' || domain === 'localhost' || domain.includes('..')) {
                console.warn(`Invalid or local domain for permissions revocation: ${domain}`);
                reject(new Error(`Invalid domain: ${domain}`));
                return;
            }
            
            chrome.permissions.remove({
                origins: [`*://*.${domain}/*`]
            }, (result) => {
                resolve(result);
            });
        } catch (e) {
            console.error(`Invalid URL for permissions revocation: ${fullDomain}`, e);
            reject(e);
        }
    });
}

export function onPermissionRemoved(callback: () => void) {
    chrome.permissions.onRemoved.addListener(callback);
}
