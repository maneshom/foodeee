export function formatDate(dateString: string | undefined): string {
  if (!dateString) return '';
  try {
    const d = new Date(dateString);
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateString;
  }
}

export function formatCurrency(amount: number | undefined | null, currency = 'INR'): string {
  if (amount === undefined || amount === null) return '';
  if (currency === 'INR') {
    return `₹${amount.toLocaleString('en-IN')}`;
  }
  return `${currency} ${amount}`;
}

export async function shareRestaurant(name: string, location: string, url: string): Promise<boolean> {
  const title = `${name} on Foodeee`;
  const text = `Check out ${name} in ${location}! Saved on Foodeee:`;

  if (navigator.share) {
    try {
      await navigator.share({
        title,
        text,
        url,
      });
      return true;
    } catch {
      // User cancelled or unsupported
    }
  }

  // Fallback to clipboard
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return true;
  } catch {
    return false;
  }
}
