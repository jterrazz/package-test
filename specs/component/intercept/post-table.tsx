import { useEffect, useState } from 'react';

type Post = { id: number; title: string };

function isPost(value: unknown): value is Post {
    return (
        typeof value === 'object' &&
        value !== null &&
        'id' in value &&
        typeof value.id === 'number' &&
        'title' in value &&
        typeof value.title === 'string'
    );
}

function isCollection(value: unknown): value is { posts: Post[]; total: number } {
    return (
        typeof value === 'object' &&
        value !== null &&
        'posts' in value &&
        Array.isArray(value.posts) &&
        value.posts.every(isPost) &&
        'total' in value &&
        typeof value.total === 'number'
    );
}

function usePosts(): { failed: boolean; posts: null | Post[]; total: number } {
    const [posts, setPosts] = useState<null | Post[]>(null);
    const [total, setTotal] = useState(0);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let alive = true;
        const load = async (): Promise<void> => {
            const response = await fetch('/api/posts');
            if (!response.ok) {
                throw new Error(`the collection answered ${response.status}`);
            }
            const body: unknown = await response.json();
            if (!isCollection(body)) {
                throw new Error('Invalid posts collection');
            }
            if (alive) {
                setPosts(body.posts);
                setTotal(body.total);
            }
        };
        void (async () => {
            try {
                await load();
            } catch {
                if (alive) {
                    setFailed(true);
                }
            }
        })();
        return () => {
            alive = false;
        };
    }, []);

    return { failed, posts, total };
}

export function PostTable() {
    const { failed, posts, total } = usePosts();
    if (failed) {
        return <p>Could not load posts</p>;
    }
    if (posts === null) {
        return <p>Loading…</p>;
    }

    return (
        <section aria-label="Posts">
            <h1>Posts</h1>
            <table>
                <caption>
                    Showing {posts.length} of {total} posts
                </caption>
                <thead>
                    <tr>
                        <th>Title</th>
                    </tr>
                </thead>
                <tbody>
                    {posts.map((post) => (
                        <tr key={post.id}>
                            <td>{post.title}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </section>
    );
}
