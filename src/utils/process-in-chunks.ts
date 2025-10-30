export async function processInChunks<T>(array: T[], processItem: (item: T) => void, chunkSize = 3, delay = 0): Promise<void> {
    function processChunk(startIndex: number): Promise<void> {
        return new Promise(resolve => {
            const endIndex = Math.min(startIndex + chunkSize, array.length);
            for (let i = startIndex; i < endIndex; i++) {
                processItem(array[i]);
            }
            if (endIndex < array.length) {
                setTimeout(() => processChunk(endIndex).then(resolve), delay);
            } else {
                resolve();
            }
        });
    }
    return processChunk(0);
}
