/** Presentation-only filtering of existing saved messages; never rewrite the save.
 * Pickup messages end in a point award; Falcon has its own capture sentence.
 * Keep encounter/blocked-flight alerts, without their instructional follow-up.
 * Ordinary movement, waiting, ability confirmations and map intros stay silent. */
export function trailNotice(message:string):string{
 if(/ \+\d+$/.test(message)||message==='Caught dinner on the wing.')return message;
 return message.match(/^(?:A .+ (?:spots you!|sniffs out your hiding place!|stops short\.|blocks your way\.)|An unseen .+ stops short\.|The flight is blocked\.)/)?.[0]??'';
}
