import { Button, Checkbox, CheckboxGroup, Text } from "deasil-components";
import { useState } from "react";
import { useT } from "../i18n/react.tsx";

/**
 * The projects a Read or Write member sees, on the invite page and on a
 * member's page: one box per project, and All projects to tick every one
 * there is now. Projects created later are not added by it; an Admin adds
 * them. Inside a `.member-fields` form the stylesheet shows the list or the
 * note that an Admin sees every project, by the role that is chosen, so it
 * works before the script has loaded.
 */
export function ProjectChecklist({
    projects,
    defaultValue,
    error = null,
}: {
    projects: { id: string; name: string }[];
    defaultValue: string[];
    error?: string | null;
}) {
    const ta = useT("account");
    const [ticked, setTicked] = useState(defaultValue);
    const adminNote = (
        <Text muted className="member-projects-all">
            {ta("accessAdminNote")}
        </Text>
    );
    // With nothing to choose, a Read or Write member could see nothing at all.
    if (projects.length === 0) {
        return (
            <>
                <Text className="member-projects">{ta("inviteNeedsProject")}</Text>
                {adminNote}
            </>
        );
    }
    return (
        <>
            <div className="member-projects">
                <CheckboxGroup
                    label={ta("projectsLabel")}
                    name="projects"
                    value={ticked}
                    onChange={setTicked}
                    description={ta("projectsAllHint")}
                    // The refusal stands until a project is ticked.
                    isInvalid={Boolean(error) && ticked.length === 0}
                    errorMessage={error}
                >
                    {projects.map((project) => (
                        <Checkbox key={project.id} value={project.id}>
                            {project.name}
                        </Checkbox>
                    ))}
                </CheckboxGroup>
                <Button
                    type="button"
                    variant="outlined"
                    onPress={() => setTicked(projects.map((project) => project.id))}
                >
                    {ta("projectsAllButton")}
                </Button>
            </div>
            {adminNote}
        </>
    );
}
