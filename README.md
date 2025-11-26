# Dharma Sanctuary: Pura Ngesti Dharma

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/asmaraputra/ngesti-dharma-cloudflare)

🌐 **Live Site:** [https://ngesti-dharma.com](https://ngesti-dharma.com)

Dharma Sanctuary is a visually stunning, elegant, and modern web experience designed to introduce Pura Ngesti Dharma to a global audience. The application serves as a digital sanctuary, reflecting the temple's serene and spiritual atmosphere. It will feature a captivating landing page with breathtaking visuals, sections detailing the temple's philosophy and activities, a blog for sharing articles and news, and a beautiful gallery to showcase photographs of events. The design prioritizes an immersive user experience, using custom illustrations, sophisticated typography, and smooth animations to create a premium, 'expensive' feel that is both informative and creatively inspiring.

## Key Features

*   **Stunning Homepage:** A captivating landing page with a full-screen hero section to welcome visitors.
*   **Informative Content:** Sections detailing the temple's philosophy, history, and activities.
*   **Elegant Blog:** A dedicated space for articles, news, and announcements, designed for maximum readability.
*   **Immersive Gallery:** A beautiful, masonry-style gallery to showcase high-quality photographs of temple life and events.
*   **Responsive Design:** A flawless experience across all devices, from mobile phones to large desktops.
*   **Sophisticated Aesthetics:** A premium design language using a carefully selected color palette, elegant typography, and smooth animations.

## Technology Stack

*   **Frontend:** React, React Router, Vite
*   **Backend:** Hono on Cloudflare Workers
*   **Styling:** Tailwind CSS, shadcn/ui
*   **Animation:** Framer Motion
*   **State Management:** Zustand
*   **Icons:** Lucide React
*   **Persistence:** Cloudflare Durable Objects

## Getting Started

Follow these instructions to get a local copy of the project up and running for development and testing purposes.

### Prerequisites

*   [Bun](https://bun.sh/) installed on your machine.
*   A [Cloudflare account](https://dash.cloudflare.com/sign-up).
*   [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/install-and-update/) installed and authenticated.

### Installation

1.  **Clone the repository:**
    ```sh
    git clone https://github.com/your-username/dharma_sanctuary.git
    ```
2.  **Navigate to the project directory:**
    ```sh
    cd dharma_sanctuary
    ```
3.  **Install dependencies:**
    ```sh
    bun install
    ```

## Development

To start the local development server, which includes both the Vite frontend and the Hono backend worker, run the following command:

```sh
bun dev
```

This will start the development server, typically on `http://localhost:3000`. The frontend will automatically reload on changes, and the worker will be rebuilt as you modify backend files.

### Project Structure

*   `src/`: Contains all the React frontend code, including pages, components, hooks, and styles.
*   `worker/`: Contains the Hono backend code that runs on Cloudflare Workers, including API routes and Durable Object logic.
*   `shared/`: Contains TypeScript types and mock data shared between the frontend and the backend.

## Deployment

This project is designed for seamless deployment to Cloudflare's global network.

1.  **Build the project:**
    ```sh
    bun build
    ```
2.  **Deploy to Cloudflare:**
    ```sh
    bun deploy
    ```

This command will build the frontend application, bundle the worker code, and deploy it using Wrangler.

Alternatively, you can deploy directly from your GitHub repository with a single click.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/asmaraputra/ngesti-dharma-cloudflare)

## License

This project is licensed under the MIT License. See the `LICENSE` file for details.