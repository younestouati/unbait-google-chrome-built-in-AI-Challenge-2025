import { Semaphore } from 'async-mutex';
// import { Semaphore } from './semaphore';  // import the Semaphore class

export class ChromeStorageUtility<T> {
    private storageKey: string;
    private semaphore = new Semaphore(1);

    constructor(storageKey: string) {
        this.storageKey = storageKey;
    }

    private rawGet(): Promise<T | null> {
        return new Promise((resolve, reject) => {
            chrome.storage.local.get(this.storageKey, (result) => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                } else {
                    resolve(result[this.storageKey] || null);
                }
            });
        });
    }

    private rawSet(data: T): Promise<void> {
        return new Promise((resolve, reject) => {
            chrome.storage.local.set({ [this.storageKey]: data }, () => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                } else {
                    resolve();
                }
            });
        });
    }

    async get(): Promise<T | null> {
        const random = Math.random() + "";
        const [_, release] = await this.semaphore.acquire();
        try {
            return await this.rawGet();
        } finally {
            release();
        }
    }
    
    async set(data: T): Promise<void> {
        const [_, release] = await this.semaphore.acquire();
        try {
            await this.rawSet(data);
        } finally {
            release();
        }
    }

    async getAndSet(callback: (data: T | null) => T | undefined): Promise<void> {
        const [_, release] = await this.semaphore.acquire();
        try {
            const data = await this.rawGet();
            const updatedData = callback(data);
            if (updatedData !== undefined) {
                await this.rawSet(updatedData);
            }
        } finally {  
            release();
        }
    }

    insertArrayItem(item: T extends any[] ? T[number] : never): Promise<void> {
        return this.get().then((result) => {
            const list = (result || []) as any[];
            list.push(item);
            return this.set(list as any);
        });
    }

    async deleteArrayItem(predicate: (item: T extends any[] ? T[number] : never) => boolean): Promise<void> {
        const fullList = await this.get();

        if (isArrayType(fullList)) {
            const withItemRemoved = fullList.filter((item) => !predicate(item as T extends any[] ? T[number] : never));
            return this.set(withItemRemoved as T);
        }
    }

    findFirstInArray(predicate: (item: T extends any[] ? T[number] : never) => boolean): Promise<T extends any[] ? T[number] : undefined> {
        return this.get().then((result) => {
            const list = (result || []) as any[];
            return list.find(predicate);
        });
    }
    
    findInArray(predicate: (item: ArrayItemType<T>) => boolean): Promise<ArrayItemType<T>[]> {
        return this.get().then((result: T | null) => {
            if (isArrayType<T>(result)) {
                // Cast the result to ArrayItemType<T>[] to align it with the filter function's expected type
                const arrayResult = result as unknown as ArrayItemType<T>[];
                return arrayResult.filter(predicate as (value: any) => boolean);
            }
            return [];
        });
    }
    
}

type ArrayItemType<U> = U extends any[] ? U[number] : never;

function isArrayType<U>(data: any): data is U[] {
    return Array.isArray(data);
}