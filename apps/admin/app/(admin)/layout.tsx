"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
	FileText,
	Home,
} from "lucide-react";
import { Button } from "@/components/tailwind/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/tailwind/ui/card";
import { Header } from "./_components/header";

export default function AdminLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	const router = useRouter();
	const [isVerified, setIsVerified] = useState(false);

	useEffect(() => {
		const token = localStorage.getItem("auth_token");
		if (!token) {
			router.push("/login");
			return;
		}

		// UX only, not a security boundary: the API verifies the JWT on every
		// protected request. This just avoids showing the admin shell for an
		// obviously expired token.
		try {
			const payload = JSON.parse(
				atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
			);
			if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
				localStorage.removeItem("auth_token");
				router.push("/login");
				return;
			}
		} catch {
			localStorage.removeItem("auth_token");
			router.push("/login");
			return;
		}

		setIsVerified(true);
	}, [router]);

	if (!isVerified) {
		// You can return a loading spinner here while the check is happening
		return <div>Loading...</div>;
	}

	return (
		<div className="grid min-h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]">
			<div className="hidden border-r bg-muted/40 md:block">
				<div className="flex h-full max-h-screen flex-col gap-2">
					<div className="flex h-14 items-center border-b px-4 lg:h-[60px] lg:px-6">
						<Link href="/" className="flex items-center gap-2 font-semibold">
							<FileText className="h-6 w-6" />
							<span className="">Dipisha's Dashboard</span>
						</Link>
					</div>
					<div className="flex-1">
						<nav className="grid items-start px-2 text-sm font-medium lg:px-4">
							<Link
								href="/"
								className="flex items-center gap-3 rounded-lg bg-primary px-3 py-2 text-primary-foreground transition-all hover:text-primary-foreground/80"
							>
								<Home className="h-4 w-4" />
								All Posts
							</Link>
						</nav>
					</div>
					<div className="mt-auto p-4">
						<Card>
							<CardHeader className="p-2 pt-0 md:p-4">
								<CardTitle>Found an Issue?</CardTitle>
								<CardDescription>
									Help us improve by reporting bugs or suggesting features.
								</CardDescription>
							</CardHeader>
							<CardContent className="p-2 pt-0 md:p-4 md:pt-0">
								<Link href="https://github.com/rovaa-org/dipisha-book-website/issues" target="_blank">
									<Button size="sm" className="w-full">
										Give Feedback
									</Button>
								</Link>
							</CardContent>
						</Card>
					</div>
				</div>
			</div>
			<div className="flex flex-col">
				<Header />
				<main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
					{children}
				</main>
			</div>
		</div>
	);
}