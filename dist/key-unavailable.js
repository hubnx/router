// What a host's fetch throws when it can't get the key or token it adds (a ChatGPT sign-in that has ended, a key store that
// won't open). `postForStream` turns every failure of fetch into "Couldn't reach …", which would hide the real reason
// from the person, so it throws `cause` instead, unchanged.
export class KeyUnavailable extends Error {
    constructor(cause) {
        super("The key couldn't be read", { cause });
        this.name = "KeyUnavailable";
    }
}
