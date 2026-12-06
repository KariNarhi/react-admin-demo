import {
  List,
  Datagrid,
  SimpleList,
  TextField,
  DateField,
  EditButton,
  DeleteButton,
} from "react-admin";
import { useMediaQuery, type Theme } from "@mui/material";
import type { Post } from "../types";

const PostList = () => {
  const isSmall = useMediaQuery((theme: Theme) => theme.breakpoints.down("sm"));
  return (
    <List<Post>>
      {isSmall ? (
        <SimpleList<Post>
          primaryText={(post) => post.title}
          secondaryText={(post) => (
            <DateField<Post> record={post} source="publishedAt" />
          )}
          rowClick="edit"
        />
      ) : (
        <Datagrid>
          <TextField<Post> source="id" />
          <TextField<Post> source="title" />
          <DateField<Post> source="publishedAt" />
          <EditButton />
          <DeleteButton />
        </Datagrid>
      )}
    </List>
  );
};

export default PostList;
